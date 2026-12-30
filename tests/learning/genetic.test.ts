import { it } from 'vitest';
import { expectLearning } from './expectLearning';

// oxlint-disable-next-line vitest/expect-expect -- the helper asserts
it('genetic learns to fly', () => expectLearning('genetic'), 60_000);
