import FormField from '@/components/form/FormField';
import formSubmitFunctionsHook from '@/hooks/formSubmitFunctionsHook';
import { Link } from 'react-router-dom';
import { signupYupSchema } from '@/utils/yupSchemas';
import { Formik, Form } from 'formik';
import AuthLayout from '@/layout/AuthLayout';
import CheckboxField from '@/components/form/CheckboxField';
import SubmitButton from '@/components/form/SubmitButton';

const SignupForm = ({ setIsSuccess }) => {
  const { SignupFormSubmit } = formSubmitFunctionsHook();
  const INITIAL_VALUES = {
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    terms: false,
  };
  return (
    <AuthLayout>
      <Formik
        initialValues={INITIAL_VALUES}
        validationSchema={signupYupSchema}
        onSubmit={
          SignupFormSubmit
            ? (values, actions) =>
                SignupFormSubmit(values, actions, setIsSuccess)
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
              <button type="button" className="btn btn-neutral w-full">
                42 connect
              </button>
              <div className="divider my-6">Or</div>
            </a>
            <fieldset
              className="fieldset w-full bg-base-100 p-0 border-none"
              disabled={isSubmitting}
            >
              <FormField
                name="username"
                type="text"
                placeholder="Username"
                label="Username"
              />
              <FormField
                name="email"
                type="email"
                placeholder="Email"
                label="Email"
              />
              <FormField
                name="password"
                type="password"
                placeholder="Password"
                label="Password"
              />
              <FormField
                name="confirmPassword"
                type="password"
                placeholder="Confirm Password"
                label="Confirm Password"
              />
              <CheckboxField
                name="terms"
                label="I have read and agree to the "
                linkText=" Terms and Conditions"
                linkTo="/terms"
              />
              <SubmitButton isSubmitting={isSubmitting} label="Sign Up" />
            </fieldset>
            <div className="mt-4 flex items-center justify-center text-sm">
              <p className="text-gray-400">Already have an account? </p>
              <Link to="/login" className="link link-primary ml-2">
                Log in
              </Link>
            </div>
          </Form>
        )}
      </Formik>
    </AuthLayout>
  );
};

export default SignupForm;
