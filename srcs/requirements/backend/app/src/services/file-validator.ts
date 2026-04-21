// ./services/file-validator.ts

import { FileTypeResult, fileTypeFromBuffer } from "file-type";
import sharp from "sharp";
import { Buffer } from "buffer"; // for Buffer handling
import * as Types from "../types/types.js"; // TypeScript types

export class FileValidator {
  private allowedExtensions: string[];

  constructor() {
    this.allowedExtensions = ['.jpg', '.jpeg', '.png'];
  }

  filename(filename: string): Types.ValidationResult {
    const result: Types.ValidationResult = { type: "file", valid: true, errors: [] };

    /* 
     * Check filename exists
     */
    if (!filename || filename.trim() === '') {
      result.valid = false;
      result.errors.push('No filename provided');
      return result;
    }

    /* 
     * Check file extension
     */
    const ext: string = filename.toLowerCase().substring(filename.lastIndexOf('.'));
    
    if (!this.allowedExtensions.includes(ext)) {
      result.valid = false;
      result.errors.push(`File extension '${ext}' not allowed. Allowed: ${this.allowedExtensions.join(', ')}`);
    }

    return result;
  }

  /**
   * Check that the buffer corresponds to a valid image.
   * - Magic bytes
   * - Real decoding
   */
  async imageContent(buffer: Buffer): Promise<Types.ValidationResult> {
    const result: Types.ValidationResult = { type: "file", valid: true, errors: [] };
    const type: FileTypeResult | undefined = await fileTypeFromBuffer(buffer);

    if (!type || !type.mime.startsWith("image/")) {
      result.valid = false;
      result.errors.push("File is not a valid image");
      return result;
    }

    try {
      await sharp(buffer).metadata();
    } catch {
      result.valid = false;
      result.errors.push("Corrupted or unreadable image");
    }
    return result;
  }

  /**
   * Resize a validated image to a uniform square.
   * No validation here.
   */
  async resizeToSquareKeepType(
    buffer: Buffer,
    size = 512,
    quality = 85
  ): Promise< Buffer > {
    const type: FileTypeResult | undefined = await fileTypeFromBuffer(buffer);
    if (!type)
      throw new Error("Unknown file type");

    let sharpInstance: sharp.Sharp = sharp(buffer).rotate().resize(size, size, {
      fit: "cover",
      position: "center"
    });

    let outputBuffer: Buffer;
    switch (type.ext) {
      case "jpg":
      case "jpeg":
        outputBuffer = await sharpInstance.jpeg({ quality }).toBuffer();
        break;
      case "png":
        outputBuffer = await sharpInstance.png({ quality }).toBuffer();
        break;
      case "webp":
        outputBuffer = await sharpInstance.webp({ quality }).toBuffer();
        break;
      default:
        // fallback to png
        outputBuffer = await sharpInstance.png({ quality }).toBuffer();
        break;
    }
    return outputBuffer;
  }
}
