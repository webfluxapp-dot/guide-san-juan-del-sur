import PostEditor from '@/components/admin/PostEditor';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <PostEditor id={(await params).id} />;
}
