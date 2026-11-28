import React from 'react'
import {useBlogPost} from '@docusaurus/plugin-content-blog/client'

export default function BlogPostInfo() {
  const {metadata: {date, readingTime}} = useBlogPost()
  const formatted = new Intl.DateTimeFormat('en', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}).format(new Date(date))
  return (
    <div className="blog-post-meta">
      <time dateTime={date}>{formatted}</time>
      {readingTime !== undefined && <span>{Math.max(1, Math.ceil(readingTime))} minute read</span>}
    </div>
  )
}
