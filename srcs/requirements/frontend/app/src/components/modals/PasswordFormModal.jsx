import { Formik, Form, Field } from 'formik';
import { passwordYupSchema } from '../../utils/yupSchemas';
import ModalActionButton from '../ui/modal/ModalActionButton';
import BasicModalLayout from '@/layout/BasicModalLayout';
import { modalIds } from '@/utils/modalIds';
import FormField from '@/components/form/FormField';
import formSubmitFunctionsHook from '@/hooks/formSubmitFunctionsHook';
const PasswordFormModal = () => {
  const { changePasswordFormSubmit } = formSubmitFunctionsHook();

  const INITIAL_VALUES = {
    password: '',
    confirmPassword: '',
  };

  return (
    <BasicModalLayout modalId={modalIds.passwordFormModalId}>
      <div className="modal-box max-w-100 w-90  max-h-120 relative">
        <div className="space-y-4">
          <Formik
            initialValues={INITIAL_VALUES}
            validationSchema={passwordYupSchema}
            onSubmit={
              changePasswordFormSubmit
                ? (values, actions) =>
                    changePasswordFormSubmit(
                      values,
                      actions,
                      modalIds.passwordFormModalId,
                    )
                : null
            }
            validateOnChange={false}
            validateOnBlur={false}
          >
            {({ isSubmitting }) => (
              <Form className="space-y-4">
                <div>
                  <p className="text-lg mb-1 font-semibold">
                    Change your Password
                  </p>
                  <p className="text-xs text-gray-400">
                    Enter your new password.
                  </p>
                </div>
                <FormField
                  name="password"
                  type="password"
                  placeholder="Enter new password"
                />

                <FormField
                  name="confirmPassword"
                  type="password"
                  placeholder="Confirm new password"
                />

                <ModalActionButton
                  modalId={modalIds.passwordFormModalId}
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

export default PasswordFormModal;
