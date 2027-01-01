/** Names the people who made the art. */

import type { Credit } from '../core/landmarks';

/**
 * Adds words, as a link if there is a safe address for it.
 *
 * Args:
 *   parent: Where to add them.
 *   text: The words.
 *   address: Where the link goes.
 */
function addLink(
	parent: HTMLElement,
	text: string,
	address: string | undefined,
): void {
	// A pack's details can come from anywhere, so only allow web addresses.
	if (address && /^https?:\/\//i.test(address)) {
		parent.createEl('a', { text, href: address });
	} else parent.createSpan({ text });
}

/**
 * Adds a short credit, such as "City Builder Bits by Kay Lousberg".
 *
 * Args:
 *   parent: Where to add it.
 *   credit: The credit.
 */
export function addCredit(parent: HTMLElement, credit: Credit): void {
	addLink(parent, credit.title, credit.link);
	parent.createSpan({ text: ' by ' });
	addLink(parent, credit.creator, credit.creatorLink);
}

/**
 * Adds a credit with its license, changes, and a way to support the creator.
 *
 * Args:
 *   parent: Where to add it.
 *   credit: The credit.
 */
export function addFullCredit(parent: HTMLElement, credit: Credit): void {
	addCredit(parent, credit);
	parent.createSpan({ text: '. ' });
	if (credit.license) {
		parent.createSpan({ text: 'License: ' });
		addLink(parent, credit.license, credit.licenseLink);
		parent.createSpan({ text: '. ' });
	}
	if (credit.changes) parent.createSpan({ text: `${credit.changes} ` });
	if (credit.supportLink) {
		addLink(parent, `Support ${credit.creator}`, credit.supportLink);
	}
}
