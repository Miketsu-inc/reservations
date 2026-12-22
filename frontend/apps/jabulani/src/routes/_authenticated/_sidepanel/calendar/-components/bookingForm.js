export function toCustomerInput(participants) {
  return participants.map((participant) => ({
    // a customer created in the panel only has a temporary id
    ...(!participant.isNewCustomer && { id: participant.customer_id }),
    first_name: participant.first_name,
    last_name: participant.last_name,
    email: participant.email || null,
    phone_number: participant.phone_number || null,
  }));
}

export function getBookingError({ time, participants, isGroup, isRecurring }) {
  if (!time) return "Enter a time";

  if (!isGroup && isRecurring && participants.length === 0) {
    return "You must have a participant for a repeating 1-on-1 booking";
  }

  return null;
}
