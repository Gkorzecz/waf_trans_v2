import { toast, cssTransition } from 'react-toastify';
import CustomNotification from './CustomNotification';
import 'animate.css/animate.min.css';

const bounce = cssTransition({
  enter: 'animate__animated animate__bounceIn',
  exit: 'animate__animated animate__backOutLeft',
});
const wobble = cssTransition({
  enter: 'animate__animated animate__wobble',
  exit: 'animate__animated animate__backOutLeft',
});

export const notify = {
  show: (message, type = 'success') => {
    toast[type](CustomNotification, {
      position: 'bottom-left',
      data: {
        title: 'Success!',
        content: message || 'Successfully done',
      },
      transition: bounce,
      icon: false,
      theme: 'colored',
    });
  },

  dark: (message = 'Hey 👋!') => {
    toast.dark(message, {
      position: 'bottom-left',
    });
  },

  warn: (message) => {
    toast.warn(CustomNotification, {
      position: 'bottom-left',
      data: {
        title: 'Warning!',
        content: message || 'Attention !',
      },
      icon: false,
      theme: 'colored',
    });
  },

  error: (message) => {
    toast.error(CustomNotification, {
      position: 'bottom-left',
      data: {
        title: 'Error!',
        content: message || 'Something went wrong',
      },
      transition: wobble,
      icon: false,
      theme: 'colored',
    });
  },
};
