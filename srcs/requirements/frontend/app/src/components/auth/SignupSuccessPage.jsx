
const SignupSuccessPage = () => {
  return (
    <div className="text-center pt-20">
      <h2 className="text-2xl font-bold mb-4 text-primary">Verify your email</h2>

      <p className="mb-4">We've sent you a link.</p>

      <p className="mb-6">
        Please check your inbox and click the link to activate your account.{' '}
        <br />
        It may take a few minutes to arrive.
      </p>

      <div className="text-sm text-gray-500">
        <p>Can't find the email? Check your spam folder.</p>
      </div>
    </div>
  );
};

export default SignupSuccessPage;
