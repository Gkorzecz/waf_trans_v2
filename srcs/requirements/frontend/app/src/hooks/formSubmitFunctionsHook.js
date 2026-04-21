import { getCurrentUser, handleSignup } from '@/apiCalls/authApi';
import { notify } from '@/utils/notify';
import { handleLogin } from '@/apiCalls/authApi';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/useAuthStore';
import { useUIStore } from '@/stores/useUIStore';
import { useRoomStore } from '@/stores/useRoomStore';
import { createRoom, getRooms } from '@/apiCalls/roomApi';
import { updateProfile } from '@/apiCalls/authApi';

const formSubmitFunctionsHook = () => {
  const login = useAuthStore.use.login();
  const navigate = useNavigate();
  const selectedRoomTab = useUIStore.use.selectedRoomTab();
  const setRooms = useRoomStore.use.setRoomsData();
  const user = useAuthStore.use.user();
  const updateUser = useAuthStore.use.updateUser();
  const SignupFormSubmit = async (values, { setSubmitting }, setIsSuccess) => {
    try {
      const res = await handleSignup(values);
      notify.show(res.message);
      setIsSuccess(true);
    } catch (error) {
      notify.error(error.response.data.message);
    } finally {
      setSubmitting(false);
    }
  };

  const setSubmitAndCloseModal = (setSubmitting, modalId) => {
    setSubmitting(false);
    const checkbox = document.getElementById(modalId);
    if (checkbox) checkbox.checked = false;
  };

  const LoginFormSubmit = async (
    values,
    { setSubmitting },
    setIs2FARequired,
  ) => {
    try {
      const res = await handleLogin(values);

      if (res.data?.needTwoFA) {
        setIs2FARequired(true);
        notify.show(
          'Two-Factor Authentication is required. Please check your email for the code.',
        );
        return;
      }
      const userData = await getCurrentUser();

      const user = {
        ...userData.data,
        status: userData?.data?.status == 'online' ? 'online' : null,
      };
      login(user);
      navigate('/home');
      notify.show(res.message);
    } catch (error) {
      notify.error(error.response.data.message);
    } finally {
      setSubmitting(false);
    }
  };

  const CreateRoomFormSubmit = async (values, { setSubmitting }, modalId) => {
    try {
      await createRoom(values.topic);
      const res = await getRooms(selectedRoomTab);

      setRooms(res.data);
      notify.show(res.data.message);
    } catch (error) {
      notify.error(error.response.data.message);
    } finally {
      setSubmitAndCloseModal(setSubmitting, modalId);
    }
  };

  const changePasswordFormSubmit = async (
    values,
    { setSubmitting },
    modalId,
  ) => {
    try {
      await updateProfile({
        ...user,
        password: values.password,
        confirmPassword: values.confirmPassword,
      });
      notify.show('Password updated successfully!');
    } catch (error) {
      notify.error(error.response.data.message);
    } finally {
      setSubmitAndCloseModal(setSubmitting, modalId);
    }
  };

  const changeUsernameFormSubmit = async (
    values,
    { setSubmitting },
    modalId,
  ) => {
    try {
      await updateProfile({
        ...user,
        username: values.username,
      });
      updateUser({ ...user, username: values.username });
      notify.show('Username updated successfully');
    } catch (error) {
      notify.error(error.response.data.message);
    } finally {
      setSubmitAndCloseModal(setSubmitting, modalId);
    }
  };

  return {
    SignupFormSubmit,
    LoginFormSubmit,
    CreateRoomFormSubmit,
    changePasswordFormSubmit,
    changeUsernameFormSubmit,
  };
};

export default formSubmitFunctionsHook;
