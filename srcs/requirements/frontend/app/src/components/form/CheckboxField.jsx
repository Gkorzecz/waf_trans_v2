import { Field } from 'formik';
import { Link } from 'react-router-dom';

const CheckboxField = ({ name, label, linkText, linkTo }) => (
  <Field name={name}>
    {({ field, meta }) => (
      <div className="mt-2">
        <div className="space-x-2 flex items-center ">
          <input
            {...field}
            type="checkbox"
            checked={field.value}
            className={`checkbox checkbox-xs ${
              meta.touched && meta.error ? 'checkbox-error' : ''
            }`}
          />
          <span className="label-text">
            {label}{''}
            {linkTo && (
              <Link to={linkTo} className="link link-primary cursor-pointer">
                {linkText}
              </Link>
            )}
          </span>
        </div>
        {meta.touched && meta.error && (
          <span className="text-error">{meta.error}</span>
        )}
      </div>
    )}
  </Field>
);

export default CheckboxField;
