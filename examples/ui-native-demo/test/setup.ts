// The native view that measures the safe area does not exist here: the library's own mock gives fixed insets.
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);

afterEach(() => {
  jest.restoreAllMocks();
});
