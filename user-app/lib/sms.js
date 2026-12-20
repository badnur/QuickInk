// Server-only SMS gateway helper (FraudChecker Link).
// The gateway key is read from the SMS_API_KEY environment variable and never
// leaves the server. Desktop and browser clients call /api/desktop/auth instead.

const SMS_GATEWAY_URL = 'https://fraudchecker.link/api/v1/sms/'

/**
 * Dispatch an SMS without blocking the request.
 * Returns true if a send was started, false if no key is configured.
 */
export function sendSms(phone, message, logTag = '[SMS]') {
  const apiKey = process.env.SMS_API_KEY
  if (!apiKey) {
    console.warn(`${logTag} SMS_API_KEY is not configured; SMS not sent.`)
    return false
  }

  try {
    const url = new URL(SMS_GATEWAY_URL)
    url.searchParams.set('api_key', apiKey)
    url.searchParams.set('number', phone)
    url.searchParams.set('message', message)
    fetch(url.toString())
      .then((r) => r.json())
      .then((d) => console.log(`${logTag} SMS dispatched to ${phone}:`, d))
      .catch((e) => console.warn(`${logTag} SMS warning:`, e.message))
    return true
  } catch (e) {
    console.warn(`${logTag} SMS dispatch error:`, e.message)
    return false
  }
}
