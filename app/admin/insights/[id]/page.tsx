import { notFound } from 'next/navigation'
import { PostForm } from '@/components/admin/PostForm'
import { getPostById } from '@/lib/posts'

interface Props {
  params: { id: string }
}

export default async function EditInsightPage({ params }: Props) {
  const post = await getPostById(params.id)
  if (!post) notFound()

  return <PostForm post={post} />
}
