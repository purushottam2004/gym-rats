/**
 * Form videos by @brofixesform, opened on Instagram (needs internet). Linked,
 * not copied: the videos stay his. Picked from the reel titles.
 */
const REELS: Record<string, string> = {
  '0eadabb0-75f6-4b00-9f71-d37ededc52ed': 'DhMpJEmo3dn', // Arnold press
  '81bdfdc2-9145-469a-a8bf-546f6f4cd727': 'DgNJoNRx3bg', // Shoulder: side raises
  '06bf08ed-f190-4572-ac58-abaaac53e5b2': 'Dfv-AwlRnFp', // Flat Dumbbell Press
  '13179761-18ff-4d34-a364-b4db69c90ed5': 'DghHfseMdRb', // Lats Pull Wide Grip
  '6c05ca94-dfa9-43af-83f6-6d700e49d1a3': 'DghHfseMdRb', // Lats Pull Short Grip
  'b11b5c8f-0bef-49fb-89fa-16dbaa381fb3': 'Dfv84KTRVh9', // Pec Dec Fly
  'b1eb4add-ea7f-4ab0-a187-900e222d18bc': 'Df762BzRnf1', // Biceps Hammer Curls
  '5366ea63-15ac-420d-b6ab-9c748fea1afa': 'DflvFSpRplx', // Biceps Dumbbell Curls
  '0dbb166b-6d77-45e6-8c11-a4a91c17fd58': 'Dfd_lAFRWEk', // Tricep rod pull down
  '8c1f00a5-76d6-472c-b18f-eafa7874089f': 'Dfd_lAFRWEk', // Tricep: V grip push down
  '6e109aff-8056-40f0-856e-778468c96eca': 'DgfU6qysSeq', // Calf Raises Machine
  '0d983825-3113-4934-87ae-1165df1bfcce': 'DgfU6qysSeq', // Calf Raises Smith Machine
}

export function formVideoUrl(liftId: string): string | null {
  const reel = REELS[liftId]
  return reel ? `https://www.instagram.com/brofixesform/reel/${reel}/` : null
}
