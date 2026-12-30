import { it } from 'vitest';
import { expectLearning } from './expectLearning';

// oxlint-disable-next-line vitest/expect-expect -- the helper asserts
it('differential learns to fly', () => expectLearning('differential'), 60_000);
