import * as Yup from 'yup';

const SUPPORTED_FORMATS = ['image/jpg', 'image/jpeg', 'image/png'];
const passwordsRule = {
  password: Yup.string()
    .required('Password is required')
    .matches(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .matches(/[a-z]/, 'Password must contain at least one lowercase letter')
    .matches(/[0-9]/, 'Password must contain at least one number')
    .min(8, 'Password must be at least 8 characters')
    .matches(
      /[!@#$%^&*.]/,
      'Password must contain at least one special character',
    ),
  confirmPassword: Yup.string()
    .oneOf([Yup.ref('password'), null], 'Passwords must match')
    .required('Confirm Password is required'),
};

const emailRule = {
  email: Yup.string()
    .required('Email is required')
    .email('Invalid email format'),
};

const usernameRule = {
  username: Yup.string()
    .required('Username is required')
    .matches(/^[a-zA-Z0-9_]+$/, 'Username allows only letters, numbers and _')
    .min(5, 'Username must be at least 5 characters'),
};

export const signupYupSchema = Yup.object({
  ...usernameRule,
  ...emailRule,
  ...passwordsRule,
  terms: Yup.boolean().oneOf([true], 'You must accept the terms'),
});

export const loginYupSchema = Yup.object({
  identifier: Yup.string().required('Username or Email is required'),
  password: passwordsRule.password,
});

export const avatarYupSchema = Yup.object({
  avatar: Yup.mixed()
    .required('A file is required')
    .test(
      'fileFormat',
      'Format not supported (JPG, JPEG, PNG only)',
      (value) => value && SUPPORTED_FORMATS.includes(value.type),
    )
    .test(
      'fileSize',
      'File too large (max 2MB)',
      (value) => value && value.size <= 2000000,
    ),
});

export const topicYupSchema = Yup.object({
  topic: Yup.string()
    .required('topic is required')
    .min(5, 'topic must be at least 5 characters')
    .max(50, 'topic must be at most 50 characters'),
});

export const passwordYupSchema = Yup.object(passwordsRule);

export const userNameYupSchema = Yup.object(usernameRule);

export const emailYupSchema = Yup.object(emailRule);
