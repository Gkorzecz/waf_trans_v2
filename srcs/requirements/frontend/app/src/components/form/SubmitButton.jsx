const SubmitButton = ({ isSubmitting, label }) => (
  <button
    type="submit"
    disabled={isSubmitting}
    className="btn btn-primary bg-linear-to-r from-primary to-purple-600
       hover:to-purple-600/90 mt-4 w-full"
  >
    {isSubmitting
      ? <span className="loading loading-spinner" />
      : label
    }
  </button>
);

export default SubmitButton;
