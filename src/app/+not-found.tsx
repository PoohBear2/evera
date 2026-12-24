import { Redirect } from 'expo-router';

/** A link to nowhere lands on whichever screen is theirs. */
export default function NotFound() {
  return <Redirect href="/" />;
}
