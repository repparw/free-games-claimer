// The service retries 75. A later transient error must never hide a hard failure.
export const retry = 75;
export const combine = (previous, next) => {
  if (previous && previous !== retry) return previous;
  return next || previous || 0;
};

export function navigationResult(error) {
  return error.name === 'TimeoutError' || String(error.message).includes('net::ERR_') ? retry : 1;
}

export function checkoutResult(error, challenged) {
  if (challenged) return 1;
  // Promise.any rejects with all the failed confirmation locators.
  const errors = error instanceof AggregateError ? error.errors : [error];
  return errors.length && errors.every(e => e.name === 'TimeoutError') ? retry : 1;
}

export function gogResult(status) {
  const outcome = String(status).toLowerCase();
  if (['claimed', 'existed', 'giveaway has ended'].includes(outcome)) return 0;
  return [
    'internal server error',
    'service unavailable',
    'bad gateway',
    'gateway timeout',
    'too many requests',
  ].includes(outcome) ? retry : 1;
}
