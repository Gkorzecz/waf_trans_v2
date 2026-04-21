import { Ajv, ValidateFunction } from "ajv"; // for custom validation
import _ajvErrors from "ajv-errors"; // for custom error messages
import _ajvFormats from "ajv-formats"; // for format validations
import _ajvKeywords from "ajv-keywords"; // for additional keywords
import * as AjvS from "../schemas/ajv-schemas.js"; // AJV validation schemas

// Initialize AJV plugins use .default to prevent issues with ES modules
const ajvErrors = typeof _ajvErrors === "function" ? _ajvErrors : _ajvErrors.default;
const ajvFormats = typeof _ajvFormats === "function" ? _ajvFormats : _ajvFormats.default;
const ajvKeywords = typeof _ajvKeywords === "function" ? _ajvKeywords : _ajvKeywords.default;

// AJV setup for JSON schema validation
const ajv: Ajv = new Ajv({ allErrors: true, $data: true, coerceTypes: true });
ajvErrors(ajv);
ajvFormats(ajv);
ajvKeywords(ajv);


export const validateUpdateProfile: ValidateFunction = ajv.compile(AjvS.updateProfile);