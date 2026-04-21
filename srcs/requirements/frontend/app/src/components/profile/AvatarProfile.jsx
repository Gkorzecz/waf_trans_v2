import { MdModeEdit } from 'react-icons/md';
import { updateProfile } from '../../apiCalls/authApi';
import { useAuthStore } from '../../stores/useAuthStore';
import { Formik, Form } from 'formik';
import { useState, useEffect, useRef } from 'react';
import { notify } from '../../utils/notify';
import { getAvatarUrl } from '../../utils/avatarUtils';
import { avatarYupSchema } from '../../utils/yupSchemas';

const AvatarProfile = () => {
  const user = useAuthStore.use.user();
  const updateAvatarUrl = useAuthStore.use.updateAvatarUrl();
  const [newAvatar, setNewAvatar] = useState(null);
  const fileInputRef = useRef(null);
  const previewUrl = newAvatar ? URL.createObjectURL(newAvatar) : null;
  const buttonRef = useRef(null);
  const statusStyles = {
    online: { dot: 'bg-green-400', text: 'text-green-400' },
    away: { dot: 'bg-yellow-400', text: 'text-yellow-400' },
    offline: { dot: 'bg-gray-500', text: 'text-gray-500' },
  };
  const currentStyle = statusStyles[user.status] || statusStyles.offline;

  const handleReset = (resetForm) => {
    setNewAvatar(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (resetForm) resetForm();
  };

  const handleSubmit = async (values, { resetForm }) => {
    try {
      const res = await updateProfile({
        ...user,
        avatar: values.avatar,
      });
      notify.show('Avatar updated successfully');
      updateAvatarUrl(res.data.avatarUrl);
      handleReset(resetForm);
    } catch (error) {
      notify.error(error.response?.data?.message || "Erreur lors de l'upload");
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (buttonRef.current && !buttonRef.current.contains(event.target)) {
        setNewAvatar(null);
        handleReset();
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => {
      document.removeEventListener('click', handleClickOutside);
    };
  });

  return (
    <div className="avatar shadow-2xl overflow-visible ">
      <div className="w-35 rounded-full lg:w-30 relative group overflow-visible">
        <div className="relative w-full h-full rounded-full ">
          <img
            className="rounded-full h-full w-full object-cover"
            src={previewUrl ? previewUrl : getAvatarUrl(user?.avatarUrl)}
            alt="Profile"
          />
          <div
            className={`absolute bottom-2  right-2 w-5 h-5 rounded-full status-dot ${currentStyle.dot}`}
          ></div>
        </div>
        <div
          className="absolute  w-10 h-10 top-2 -right-2  rounded-full flex justify-center items-center
        bg-linear-to-br from-primary to-purple-600
        border-2 border-white/60"
        >
          <MdModeEdit className="text-2xl text-white" />
          <Formik
            initialValues={{ avatar: null }}
            validationSchema={avatarYupSchema}
            onSubmit={handleSubmit}
          >
            {({ setFieldValue, resetForm, submitForm, isSubmitting }) => (
              <Form className="z-10">
                <input
                  ref={fileInputRef}
                  name="avatar"
                  type="file"
                  accept="image/png, image/jpeg, image/jpg"
                  className=" opacity-0 absolute inset-0 w-full h-full cursor-pointer z-10 hover-lift transition-all ease-in-out"
                  onChange={(event) => {
                    const file = event.currentTarget.files[0];
                    setNewAvatar(file);
                    setFieldValue('avatar', file);
                  }}
                />
                {newAvatar && (
                  <div ref={buttonRef}>
                    <div className="absolute -bottom-26 -left-14 gap-8 lg:-bottom-20 lg:-left-12 w-full h-10 flex items-center justify-center lg:gap-4 z-20">
                      <button
                        type="button"
                        className="btn btn-sm btn-circle  btn-error"
                        onClick={() => handleReset(resetForm)}
                      >
                        X
                      </button>
                      <button
                        type="submit"
                        className="btn btn-sm btn-circle btn-success"
                        disabled={isSubmitting}
                        onClick={submitForm}
                      >
                        V
                      </button>
                    </div>
                  </div>
                )}
              </Form>
            )}
          </Formik>
        </div>
      </div>
    </div>
  );
};

export default AvatarProfile;
