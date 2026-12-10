'use strict'

/* eslint-disable @typescript-eslint/no-require-imports */

if (process.platform === 'win32') {
  const fs = require('node:fs')
  const path = require('node:path')
  const originalSymlinkSync = fs.symlinkSync

  // Directory junctions work without the symlink privilege required by Windows.
  fs.symlinkSync = function (target, linkPath, type) {
    if (type !== undefined) {
      return originalSymlinkSync.call(fs, target, linkPath, type)
    }

    const resolvedTarget = path.isAbsolute(target)
      ? target
      : path.resolve(path.dirname(path.resolve(linkPath)), target)

    try {
      const linkType = fs.statSync(resolvedTarget).isDirectory()
        ? 'junction'
        : 'file'

      return originalSymlinkSync.call(fs, target, linkPath, linkType)
    } catch (error) {
      if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') {
        throw error
      }

      return originalSymlinkSync.call(fs, target, linkPath)
    }
  }

  require('node:module').syncBuiltinESMExports()
}
