const { ValidationError, ConflictError } = require('./errors');

// Messages for UNIQUE constraints: which form field is wrong and why.
const UNIQUE_FIELDS = {
  stations_name_unique: { name: 'A station with this name already exists' },
  bikes_code_unique: { code: 'A bike with this code already exists' }
};

// Turns a PostgreSQL error into an application error with a safe message.
// Other errors are returned without changes and become 500.
function fromDatabaseError(error, isDelete) {
  switch (error.code) {
    case '23505': // unique violation
      return new ConflictError(UNIQUE_FIELDS[error.constraint], 'This value must be unique');
    case '23001': // restrict violation: ON DELETE RESTRICT in PostgreSQL 18 and newer
      return new ConflictError(undefined, 'Cannot delete: other records use this one');
    case '23503': // foreign key violation
      return isDelete
        ? new ConflictError(undefined, 'Cannot delete: other records use this one')
        : new ValidationError(undefined, 'The request refers to a record that does not exist');
    case '23514': // check violation
      return new ValidationError(undefined, 'A value breaks the rules of the database');
    case '22P02': // invalid input syntax, for example a bad UUID
    case '22021': // invalid character, for example ?q=%00
      return new ValidationError(undefined, 'Invalid id or value format');
    default:
      return error;
  }
}

module.exports = fromDatabaseError;
