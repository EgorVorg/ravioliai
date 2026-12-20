import { redirect } from '@sveltejs/kit';
import { needsOnboarding } from '$lib/server/onboarding';
import { getOnboardingCompletedAt } from '$lib/server/profile';

export const load = ({ url }) => {
	if (needsOnboarding(getOnboardingCompletedAt(), url.pathname)) {
		redirect(303, '/onboarding');
	}
};
