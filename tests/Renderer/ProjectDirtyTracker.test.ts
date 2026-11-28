// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'

import {
    isProjectDirty,
    markProjectClean,
    markProjectDirty,
    resetProjectViewModel,
    useProjectViewModel,
} from '../../ViewModel'

describe('ProjectDirtyTracker in ViewModel', () => {
    beforeEach(() => {
        resetProjectViewModel()
    })

    it('tracks dirty and clean project states', () => {
        const projectVm = useProjectViewModel()
        expect(isProjectDirty(projectVm)).toBe(false)

        markProjectDirty(projectVm)
        expect(isProjectDirty(projectVm)).toBe(true)

        markProjectClean(projectVm)
        expect(isProjectDirty(projectVm)).toBe(false)
    })
})
