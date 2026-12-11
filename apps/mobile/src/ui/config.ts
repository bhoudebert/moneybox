/** One server for everybody, fixed when the app is built. In development it is this computer, through adb reverse. */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? (__DEV__ ? "http://localhost:8080" : "");
