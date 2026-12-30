import { it } from 'vitest';
import { expectLearning } from './expectLearning';

// oxlint-disable-next-line vitest/expect-expect -- the helper asserts
it('evolution-strategy learns to fly', () => expectLearning('evolution-strategy'), 60_000);
