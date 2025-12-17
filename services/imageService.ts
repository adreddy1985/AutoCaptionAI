import piexif from 'piexifjs';
import { LocationInfo } from '../types';

/**
 * Reads a File object and returns a base64 data URL string.
 */
export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

/**
 * Converts DMS (Degrees, Minutes, Seconds) array to Decimal Degrees.
 */
const dmsToDecimal = (dms: number[], ref: string): number => {
  if (!dms || dms.length < 3) return 0;
  
  const calculate = (val: any) => {
    if (Array.isArray(val)) {
      if (val[1] === 0) return 0;
      return val[0] / val[1];
    }
    return Number(val);
  };

  const d = calculate(dms[0]);
  const m = calculate(dms[1]);
  const s = calculate(dms[2]);

  let decimal = d + m / 60 + s / 3600;

  if (ref === 'S' || ref === 'W') {
    decimal = decimal * -1;
  }
  return decimal;
};

/**
 * Extracts GPS location info from JPEG EXIF data.
 */
export const extractLocationData = (exifObj: any): LocationInfo | undefined => {
  try {
    const gps = exifObj['GPS'];
    if (!gps) return undefined;

    // 1. Try Primary GPS Tags (Camera Location)
    const latDMS = gps[piexif.GPSIFD.GPSLatitude];
    const latRef = gps[piexif.GPSIFD.GPSLatitudeRef];
    const longDMS = gps[piexif.GPSIFD.GPSLongitude];
    const longRef = gps[piexif.GPSIFD.GPSLongitudeRef];

    if (latDMS && latRef && longDMS && longRef) {
      try {
        const latitude = dmsToDecimal(latDMS, latRef);
        const longitude = dmsToDecimal(longDMS, longRef);
        
        // Basic validation for coordinate range
        if (latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180) {
           return {
            latitude,
            longitude,
            label: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`
          };
        }
      } catch (parseError) {
        console.warn("Found primary GPS tags but failed to parse values:", parseError);
      }
    }

    // 2. Try Destination GPS Tags (Subject Location)
    // Useful if the image metadata describes the location shown rather than camera position
    const destLatDMS = gps[piexif.GPSIFD.GPSDestLatitude];
    const destLatRef = gps[piexif.GPSIFD.GPSDestLatitudeRef];
    const destLongDMS = gps[piexif.GPSIFD.GPSDestLongitude];
    const destLongRef = gps[piexif.GPSIFD.GPSDestLongitudeRef];

    if (destLatDMS && destLatRef && destLongDMS && destLongRef) {
       try {
        const latitude = dmsToDecimal(destLatDMS, destLatRef);
        const longitude = dmsToDecimal(destLongDMS, destLongRef);

        if (latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180) {
           return {
            latitude,
            longitude,
            label: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`
          };
        }
       } catch (parseError) {
         console.warn("Found destination GPS tags but failed to parse values:", parseError);
       }
    }

  } catch (e) {
    console.error("Error parsing GPS data from EXIF:", e);
  }
  return undefined;
};

/**
 * Reads EXIF data from a JPEG base64 string.
 */
export const getExifData = (dataUrl: string): { 
  originalCaption?: string, 
  location?: LocationInfo, 
  exifObj?: any,
  cameraModel?: string,
  dateTaken?: string 
} => {
  try {
    // Piexifjs throws if not valid jpeg or no exif
    const exifObj = piexif.load(dataUrl);
    
    // Attempt to read caption from ImageDescription (0x010e) or UserComment (0x9286)
    let originalCaption = '';
    
    // 0th IFD - ImageDescription
    if (exifObj['0th'] && exifObj['0th'][piexif.ImageIFD.ImageDescription]) {
      // Decode potential UTF-8 binary string back to JS string
      const raw = exifObj['0th'][piexif.ImageIFD.ImageDescription];
      try {
          // If it was stored as UTF-8 bytes in a string
          originalCaption = decodeURIComponent(escape(raw));
      } catch (e) {
          // Fallback if standard ASCII
          originalCaption = raw;
      }
    }
    // Exif IFD - UserComment
    else if (exifObj['Exif'] && exifObj['Exif'][piexif.ExifIFD.UserComment]) {
        // UserComment often has a header 'ASCII\0\0\0' or similar logic, piexif might return raw bytes or string
        // We will stick to ImageDescription for simplicity as it's more standard for visible captions
    }

    const location = extractLocationData(exifObj);

    // Extract Camera Model
    let cameraModel: string | undefined = undefined;
    if (exifObj['0th'] && exifObj['0th'][piexif.ImageIFD.Model]) {
        cameraModel = exifObj['0th'][piexif.ImageIFD.Model];
    }

    // Extract Date Taken
    let dateTaken: string | undefined = undefined;
    if (exifObj['Exif'] && exifObj['Exif'][piexif.ExifIFD.DateTimeOriginal]) {
        dateTaken = exifObj['Exif'][piexif.ExifIFD.DateTimeOriginal];
    } else if (exifObj['0th'] && exifObj['0th'][piexif.ImageIFD.DateTime]) {
        dateTaken = exifObj['0th'][piexif.ImageIFD.DateTime];
    }

    return { originalCaption, location, exifObj, cameraModel, dateTaken };

  } catch (error) {
    // console.warn("No EXIF data found or not a JPEG", error);
    return { };
  }
};

/**
 * Embeds a new caption into the JPEG EXIF metadata (ImageDescription).
 * Returns the new binary string (or buffer) to write to file.
 */
export const embedCaptionInJpeg = async (originalFile: File, caption: string): Promise<Blob> => {
  const base64 = await fileToBase64(originalFile);
  
  let exifObj;
  try {
    exifObj = piexif.load(base64);
  } catch (e) {
    // If no existing EXIF, create structure
    exifObj = { "0th": {}, "Exif": {}, "GPS": {}, "1st": {}, "thumbnail": null };
  }

  if (!exifObj['0th']) {
    exifObj['0th'] = {};
  }

  // Encode caption to UTF-8 binary string to support Emojis and special characters.
  // This prevents 'The string contains invalid characters' error in window.btoa() 
  // which is used internally by piexif.dump / insert when handling the EXIF blob.
  const utf8Bytes = new TextEncoder().encode(caption);
  let binaryCaption = "";
  for (let i = 0; i < utf8Bytes.length; i++) {
    binaryCaption += String.fromCharCode(utf8Bytes[i]);
  }

  // Set ImageDescription
  exifObj['0th'][piexif.ImageIFD.ImageDescription] = binaryCaption;
  // Also set XPTitle (Windows) or UserComment for broader compatibility if desired, 
  // but ImageDescription is the standard field.

  const exifStr = piexif.dump(exifObj);
  
  // Insert into image
  const newBase64 = piexif.insert(exifStr, base64);
  
  // Convert back to Blob
  const byteString = atob(newBase64.split(',')[1]);
  const mimeString = newBase64.split(',')[0].split(':')[1].split(';')[0];
  const ab = new ArrayBuffer(byteString.length);
  const ia = new Uint8Array(ab);
  for (let i = 0; i < byteString.length; i++) {
    ia[i] = byteString.charCodeAt(i);
  }
  
  return new Blob([ab], { type: mimeString });
};