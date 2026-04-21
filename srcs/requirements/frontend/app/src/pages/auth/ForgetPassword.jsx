import { Formik, Form } from 'formik';
import api from '@/lib/axios';
import { notify } from '@/utils/notify';
import { emailYupSchema } from '@/utils/yupSchemas';
import SubmitButton from '@/components/form/SubmitButton';
import FormField from '@/components/form/FormField';

const ForgetPassword = () => {
  const handleSubmit = async (values, { setSubmitting }) => {
    try {
      const res = await api.post('/auth/forgot/password', {
        email: values.email,
      });
      notify.show(res.data.message);
    } catch (error) {
      notify.error(error.response.data.message);
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <>
      <div className="flex items-center justify-center h-screen">
        <Formik
          initialValues={{
            email: '',
          }}
          validationSchema={emailYupSchema}
          onSubmit={handleSubmit}
          validateOnChange={false}
          validateOnBlur={false}
        >
          {({ isSubmitting }) => (
            <Form className="flex flex-col w-sm p-4 justify-center items-center">
              <fieldset
                className="fieldset w-full border-none"
                disabled={isSubmitting}
              >
                <FormField
                  name="email"
                  type="text"
                  placeholder="Enter your email"
                  label="Email"
                />

                <SubmitButton
                  isSubmitting={isSubmitting}
                  label="Send reset link"
                />
              </fieldset>
            </Form>
          )}
        </Formik>
      </div>
    </>
  );
};

export default ForgetPassword;
