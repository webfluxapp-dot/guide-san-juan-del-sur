import BusinessEditor from '@/components/admin/BusinessEditor';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <BusinessEditor id={(await params).id} />;
}
