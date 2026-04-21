import api from '@/lib/axios';

export const getCurrentUser = async () => {
  const res = await api.get(`user/me`);
  return res.data;
};

export const handleSignup = async (values) => {
  const res = await api.post(`auth/signup`, {
    username: values.username.toLowerCase().trim(),
    email: values.email.toLowerCase().trim(),
    password: values.password,
    passwordConfirm: values.confirmPassword,
    acceptToS: values.terms,
  });
  return res.data;
};

export const handleLogin = async (values) => {
  const res = await api.post(`auth/signin`, {
    identifier: values.identifier.toLowerCase().trim(),
    password: values.password,
  });
  return res.data;
};

export const updateProfile = async (user) => {
  const formData = new FormData();
  // delete user['userId'];
  formData.append('email', user.email.toLowerCase().trim());
  formData.append('username', user.username.toLowerCase().trim());
  formData.append('twoFA', user.twoFA);
  formData.append('avatar', user.avatar);
  if ('password' in user && 'confirmPassword' in user) {
    formData.append('password', user.password);
    formData.append('confirmPassword', user.confirmPassword);
  }
  const res = await api.post(`user/profile`, formData);
  return res.data;
};

export const twoFAVerification = async (code) => {
  const res = await api.post(`auth/2fa/verify`, { code });
  return res.data;
};

export const exportProfile = async (format) => {
  const res = await fetch(`/user/exportdata?type=${format}`, { method: 'GET' });
  return res;
};

export const generateAPiKey = async (reset) => {
  const res = await api.post(`/user/apikey`, { reset });
  return res.data;
};
