export const StatusMessage = ({ type, message }) => {
  if (!message) return null;
  return <p className={`message ${type || 'info'}`}>{message}</p>;
};
