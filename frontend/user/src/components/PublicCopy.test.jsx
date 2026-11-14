// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import PrivacyPolicy from '../pages/PrivacyPolicy.jsx'
import TermsAndConditions from '../pages/TermsAndConditions.jsx'

const DEMO_COPY = /(UI preview|not connected to the salon|demonstration only|QA preview|QA sample|illustrative|QA demo)/i

describe('customer-facing copy', () => {
  it('Privacy and Terms render with no numbered marker or demo wording', () => {
    for (const Page of [PrivacyPolicy, TermsAndConditions]) {
      const { container, unmount } = render(<Page />)
      const markers = [...container.querySelectorAll('p')].filter((el) => /^00\d\.$/.test(el.textContent.trim()))
      expect(markers).toHaveLength(0)
      expect(container.textContent).not.toMatch(DEMO_COPY)
      unmount()
    }
  })
})
