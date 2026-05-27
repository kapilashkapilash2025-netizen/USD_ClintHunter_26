import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { leads } = body as { leads: Record<string, unknown>[] };

    if (!Array.isArray(leads) || leads.length === 0) {
      return NextResponse.json({ error: 'No leads provided' }, { status: 400 });
    }

    let imported = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (const lead of leads) {
      try {
        // Check for duplicates by businessName + country
        const existing = await prisma.lead.findFirst({
          where: {
            businessName: { equals: String(lead.businessName || '') },
            country: { equals: String(lead.country || '') },
          },
        });

        if (existing) {
          skipped++;
          continue;
        }

        await prisma.lead.create({
          data: {
            businessName: String(lead.businessName || 'Unknown Business'),
            contactPerson: lead.contactPerson ? String(lead.contactPerson) : null,
            category: String(lead.category || 'General'),
            country: String(lead.country || 'United States'),
            city: lead.city ? String(lead.city) : null,
            websiteUrl: lead.websiteUrl ? String(lead.websiteUrl) : null,
            instagramUrl: lead.instagramUrl ? String(lead.instagramUrl) : null,
            facebookUrl: lead.facebookUrl ? String(lead.facebookUrl) : null,
            linkedinUrl: lead.linkedinUrl ? String(lead.linkedinUrl) : null,
            email: lead.email ? String(lead.email) : null,
            phone: lead.phone ? String(lead.phone) : null,
            whatsapp: lead.whatsapp ? String(lead.whatsapp) : null,
            source: String(lead.source || 'csv'),
            sourceUrl: lead.sourceUrl ? String(lead.sourceUrl) : null,
            hasWebsite: Boolean(lead.websiteUrl),
            notes: lead.notes ? String(lead.notes) : null,
          },
        });
        imported++;
      } catch (err) {
        errors.push(`Failed to import: ${lead.businessName}`);
      }
    }

    return NextResponse.json({ imported, skipped, errors, total: leads.length });
  } catch (error) {
    console.error('Import error:', error);
    return NextResponse.json({ error: 'Import failed' }, { status: 500 });
  }
}
