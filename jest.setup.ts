// In-memory AsyncStorage, so the set cache can be tested without a phone.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
