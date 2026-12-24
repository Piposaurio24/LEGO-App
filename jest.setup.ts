// In-memory AsyncStorage, so the set cache can be tested without a phone.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// Where the app thinks its server is. Tests answer these calls themselves.
process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://project.example';
process.env.EXPO_PUBLIC_SUPABASE_KEY = 'sb_publishable_test';
