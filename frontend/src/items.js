import { DropIcon, GasPumpIcon, HouseLineIcon, LightningIcon, ScalesIcon, UsersThreeIcon, WalletIcon, WrenchIcon } from '@phosphor-icons/react'

// Everything that can be pinned.
export const ITEMS = {
  'my-dues': { name: 'My dues', about: 'What your flat has to pay', icon: WalletIcon, to: '/my-flat' },
  unpaid: { name: 'Flats with dues', about: 'Who still has to pay', icon: HouseLineIcon, to: '/flats' },
  electricity: { name: 'Electricity', about: 'Monthly bill', icon: LightningIcon, to: '/items/electricity' },
  wasa: { name: 'WASA', about: 'Water and sewerage', icon: DropIcon, to: '/items/wasa' },
  salaries: { name: 'Staff salaries', about: 'Guards, cleaners', icon: UsersThreeIcon, to: '/items/salaries' },
  diesel: { name: 'Diesel', about: 'Generator fuel', icon: GasPumpIcon, to: '/items/diesel' },
  maintenance: { name: 'Maintenance', about: 'Every job and its cost', icon: WrenchIcon, to: '/items/maintenance' },
  balance: { name: 'Building balance', about: 'Income minus expenses', icon: ScalesIcon, to: '/expenses' },
}
export const CATEGORY_KEYS = ['electricity', 'wasa', 'salaries', 'diesel', 'maintenance']
