import React from 'react';

const BasicModalLayout = ({ children, modalId }) => {
  return (
    <div>
      <input type="checkbox" id={modalId} className="modal-toggle" readOnly />
      <div className="modal" role="dialog">
        {children}
        <label className="modal-backdrop" htmlFor={modalId}>
          Close
        </label>
      </div>
    </div>
  );
};

export default BasicModalLayout;
