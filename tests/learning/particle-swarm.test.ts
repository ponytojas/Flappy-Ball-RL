import { it } from 'vitest';
import { expectLearning } from './expectLearning';

// oxlint-disable-next-line vitest/expect-expect -- the helper asserts
it('particle-swarm learns to fly', () => expectLearning('particle-swarm'), 60_000);
