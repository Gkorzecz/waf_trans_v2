import { Formik, Form } from 'formik';
import BasicModalLayout from '@/layout/BasicModalLayout';
import { topicYupSchema } from '@/utils/yupSchemas';
import formSubmitFunctionsHook from '@/hooks/formSubmitFunctionsHook';
import FormField from '@/components/form/FormField';
import { modalIds } from '@/utils/modalIds';
import ModalActionButton from '../ui/modal/ModalActionButton';

const CreateRoomModal = () => {
  const { CreateRoomFormSubmit } = formSubmitFunctionsHook();
  const INITIAL_VALUES = {
    topic: '',
  };

  return (
    <BasicModalLayout modalId={modalIds.createRoomModalId}>
      <div className="modal-box max-w-100 w-full min-h-40 flex flex-col justify-center p-0 relative">
        <Formik
          initialValues={INITIAL_VALUES}
          validationSchema={topicYupSchema}
          onSubmit={
            CreateRoomFormSubmit
              ? (values, actions) =>
                  CreateRoomFormSubmit(values, actions, modalIds.createRoomModalId)
              : null
          }
          validateOnChange={false}
          validateOnBlur={false}
        >
          {({ isSubmitting }) => (
            <Form className="space-y-4 p-6">
              <p className="text-lg leading-6 mb-1 font-medium">Create a new room</p>
              <FormField
                name="topic"
                type="text"
                placeholder="Enter your topic"
              />
              <ModalActionButton modalId={modalIds.createRoomModalId} isSubmitting={isSubmitting} />
            </Form>
          )}
        </Formik>
      </div>
    </BasicModalLayout>
  );
};

export default CreateRoomModal;
