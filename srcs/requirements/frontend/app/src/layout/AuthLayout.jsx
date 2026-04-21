const AuthLayout = ({ children }) => (
  <div className="flex items-center justify-center h-screen">
    <div className="flex flex-col w-sm p-4">
      {children}
    </div>
  </div>
);

export default AuthLayout;
