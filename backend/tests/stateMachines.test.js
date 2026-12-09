import { describe, test, expect } from '@jest/globals';
import { runStateMachineTests } from '../../frontend/src/state/stateMachines.test.js';

describe('Interaction design state machines', () => {
  test('socket, message, and call transitions enforce valid and blocked paths', () => {
    expect(runStateMachineTests()).toBe(true);
  });
});
