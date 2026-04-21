import FormField from '@/components/form/FormField';
import { Link } from 'react-router-dom';
import { loginYupSchema } from '@/utils/yupSchemas';
import { Formik, Form, Field } from 'formik';
import SubmitButton from '@/components/form/SubmitButton';
import formSubmitFunctionsHook from '@/hooks/formSubmitFunctionsHook';

const LoginForm = ({ setIs2FARequired }) => {
  const { LoginFormSubmit } = formSubmitFunctionsHook();
  const INITIAL_VALUES = {
    identifier: '',
    password: '',
  };
  return (
    <Formik
      initialValues={INITIAL_VALUES}
      validationSchema={loginYupSchema}
      onSubmit={
        LoginFormSubmit
          ? (values, actions) =>
              LoginFormSubmit(values, actions, setIs2FARequired)
          : null
      }
      validateOnChange={false}
      validateOnBlur={false}
    >
      {({ isSubmitting }) => (
        <Form className="flex flex-col w-sm p-4 justify-center items-center">
          <a
            href = {`https://api.intra.42.fr/oauth/authorize?client_id=${import.meta.env.VITE_42_CLIENT_ID}&redirect_uri=${encodeURIComponent(import.meta.env.VITE_42_REDIRECT_URI)}&response_type=code`}
            className="w-full text-center"
          >
            <button type="button" className=" flex btn btn-neutral w-full">
              42 connect
            </button>
          </a>
          <div className="divider my-8">Or</div>
          <fieldset
            className="fieldset w-full bg-base-100 p-0 border-none"
            disabled={isSubmitting}
          >
            <FormField
              name="identifier"
              type="text"
              placeholder="Username or Email"
              label="Username or Email"
            />
            <Field name="password">
              {({ field, meta }) => (
                <div className="mb-2">
                  <div className="flex justify-between">
                    <label className="label">Password</label>
                    <label className="label">
                      <Link
                        to="/forget-password"
                        className="link link-primary ml-2"
                      >
                        Forget password?
                      </Link>
                    </label>
                  </div>
                  <input
                    {...field}
                    type="password"
                    className={`input w-full ${
                      meta.touched && meta.error ? 'input-error' : ''
                    }`}
                    placeholder="Enter your password"
                  />
                  {meta.touched && meta.error ? (
                    <span className="text-error">{meta.error}</span>
                  ) : null}
                </div>
              )}
            </Field>
            <SubmitButton isSubmitting={isSubmitting} label="Login" />
          </fieldset>
          <div className="mt-4 flex items-center justify-center text-sm">
            <p className="text-gray-400">Don't have an account?</p>
            <Link to="/signup" className="link link-primary ml-2">
              Sign up
            </Link>
          </div>
        </Form>
      )}
    </Formik>
  );
};

export default LoginForm;
