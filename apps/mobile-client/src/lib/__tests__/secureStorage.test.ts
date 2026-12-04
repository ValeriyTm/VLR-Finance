import * as SecureStore from 'expo-secure-store';
import {
  getRefreshToken,
  setRefreshToken,
  clearTokens,
} from './secureStorage';

describe('secureStorage', () => {
  it('round-trips the refresh token', async () => {
    await setRefreshToken('rt-123');
    expect(await getRefreshToken()).toBe('rt-123');
  });

  it('returns null when empty', async () => {
    await clearTokens();
    expect(await getRefreshToken()).toBeNull();
  });

  it('clears the token', async () => {
    await setRefreshToken('rt-abc');
    await clearTokens();
    expect(SecureStore.getItemAsync).toHaveBeenCalledWith('vlr_refresh_token');
    expect(await getRefreshToken()).toBeNull();
  });
});
