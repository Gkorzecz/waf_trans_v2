import { Field } from 'formik';

const FormField = ({ name, type, placeholder, label }) => {
  return (
    <Field name={name}>
      {({ field, meta }) => (
        <div className="mb-2">
          {label && <label className="label">{label}</label>}
          <input
            {...field}
            type={type}
            className={`input w-full rounded outline-hidden ${
              meta.touched && meta.error ? 'input-error' : ''
            }`}
            placeholder={placeholder}
          />
          {meta.touched && meta.error && (
            <span className="text-error text-sm">{meta.error}</span>
          )}
        </div>
      )}
    </Field>
  );
};

export default FormField
