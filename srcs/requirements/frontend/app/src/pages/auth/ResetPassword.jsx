import { Formik, Form } from 'formik';
import api from '@/lib/axios';
import { notify } from '@/utils/notify';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { passwordYupSchema } from '@/utils/yupSchemas';
import SubmitButton from '@/components/form/SubmitButton';
import FormField from '@/components/form/FormField';

const ResetPassword = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const handleSubmit = async (values, { setSubmitting }) => {
    try {
      const res = await api.post('/auth/reset/password', {
        token,
        password: values.password,
        passwordConfirm: values.confirmPassword,
      });
      notify.show(res.message);
      navigate('/login');
    } catch (error) {
      notify.error(error.response.data.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex items-center justify-center h-screen">
      <Formik
        initialValues={{
          password: '',
          confirmPassword: '',
        }}
        validationSchema={passwordYupSchema}
        onSubmit={handleSubmit}
        validateOnChange={false}
        validateOnBlur={false}
      >
        {({ isSubmitting }) => (
          <Form className="flex flex-col w-sm p-4 justify-center items-center">
            <fieldset
              className="fieldset w-full bg-base-100 p-0 border-none"
              disabled={isSubmitting}
            >
              <FormField
                name="password"
                type="password"
                placeholder="Enter your new password"
                label="Password"
              />
              <FormField
                name="confirmPassword"
                type="password"
                placeholder="Confirm your new password"
                label="Confirm Password"
              />
              <SubmitButton isSubmitting={isSubmitting} label="Reset" />
            </fieldset>
          </Form>
        )}
      </Formik>
    </div>
  );
};

export default ResetPassword;
