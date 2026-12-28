/** What is switched on. A form stays off until the backend can receive it: it must never look sent when it is not. */
export const features: { contactForm: boolean; deletionForm: boolean } = {
  contactForm: false,
  deletionForm: false,
};
