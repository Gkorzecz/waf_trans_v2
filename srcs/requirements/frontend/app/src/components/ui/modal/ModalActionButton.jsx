const ModalActionButton = ({ modalId, isSubmitting }) => {
  return (
    <div className="w-full bg-red-600/0 space-x-4 flex justify-end mt-4">
      <label
        htmlFor={modalId}
        className="btn rounded flex-1 px-4 py-2 bg-linear-to-r from-error to-red-600
       hover:to-red-600/90 hover-lift transition-all ease-in-out"
        type="button"
      >
        Cancel
      </label>

      <button
        className="btn rounded flex-1 px-4 py-2 bg-linear-to-r from-primary to-purple-600
       hover:to-purple-600/90 hover-lift transition-all ease-in-out"
        type="submit"
      >
        {isSubmitting ? (
          <span className="loading loading-spinner text-primary"></span>
        ) : (
          'Save'
        )}
      </button>
    </div>
  );
};

export default ModalActionButton;
