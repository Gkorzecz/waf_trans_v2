import { useAuthStore } from '../../stores/useAuthStore';
import { Formik, Form } from 'formik';
import { userNameYupSchema } from '../../utils/yupSchemas';
import formSubmitFunctionsHook from '@/hooks/formSubmitFunctionsHook';
import ModalActionButton from '../ui/modal/ModalActionButton';
import BasicModalLayout from '@/layout/BasicModalLayout';
import { modalIds } from '@/utils/modalIds';
import FormField from '@/components/form/FormField';
const UserNameFormModal = () => {
  const user = useAuthStore.use.user();
  const { changeUsernameFormSubmit } = formSubmitFunctionsHook();

  return (
    <BasicModalLayout modalId={modalIds.usernameFormModalId}>
      <div className="modal-box max-w-100 w-90  max-h-120 relative">
        <div className="space-y-4">
          <Formik
            initialValues={{
              username: user?.username,
            }}
            validationSchema={userNameYupSchema}
            onSubmit={
              changeUsernameFormSubmit
                ? (values, actions) =>
                    changeUsernameFormSubmit(
                      values,
                      actions,
                      modalIds.usernameFormModalId,
                    )
                : null
            }
            validateOnChange={false}
            validateOnBlur={false}
          >
            {({ isSubmitting }) => (
              <Form className="space-y-4">
                <p className="text-lg mb-1 font-semibold">
                  Change your username
                </p>
                <p className="text-xs text-gray-400">
                  {' '}
                  Enter your new username{' '}
                </p>
                <FormField
                  name="username"
                  type="text"
                  placeholder="Enter your username"
                />
                <ModalActionButton
                  modalId={modalIds.usernameFormModalId}
                  isSubmitting={isSubmitting}
                />
              </Form>
            )}
          </Formik>
        </div>
      </div>
    </BasicModalLayout>
  );
};

export default UserNameFormModal;
