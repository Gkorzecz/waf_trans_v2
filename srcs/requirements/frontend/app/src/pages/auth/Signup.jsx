import { useState } from "react";
import SignupForm from "@/components/auth/SignupForm";
import SignupSuccessPage from "@/components/auth/SignupSuccessPage";
const Signup = () => {
  const [isSuccess, setIsSuccess] = useState(false);
  return (
    <>
      {!isSuccess ? (
        <SignupForm setIsSuccess={setIsSuccess} />
      ) : (
        <SignupSuccessPage />
      )}
    </>
  );
};

export default Signup;
