import {
	Button,
	Dialog,
	DialogActions,
	DialogContent,
	DialogContentText,
	DialogTitle,
	IconButton,
	ListItemText,
	Menu,
	MenuItem,
	SvgIcon,
	TextField,
} from '@mui/material'
import {type FormEvent, useState} from 'react'
import {
	deleteResourcePreset,
	isSamePresetName,
	loadResourcePresets,
	type ResourcePreset,
	saveResourcePreset,
} from './resourcePresets.ts'

// The "delete" icon from Material Icons (Apache 2.0), inlined like the icons in ThemeModeToggle.tsx.
const deletePath = 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z'

interface ResourcePresetsProps {
	/** The currently unticked resources. */
	excluded: ReadonlySet<string>
	onExcludedChange: (excluded: Set<string>) => void
}

/** Whether `preset` unticks exactly the resources in `excluded`. */
function matches(preset: ResourcePreset, excluded: ReadonlySet<string>): boolean {
	return (
		preset.excludedResources.length === excluded.size &&
		preset.excludedResources.every((resource) => excluded.has(resource))
	)
}

/**
 * Buttons to save the current resource selection under a name, and a menu of the saved ones
 * to restore (click) or delete (bin icon, after confirming). They're kept in the browser, see resourcePresets.ts.
 */
export function ResourcePresets({excluded, onExcludedChange}: ResourcePresetsProps) {
	const [presets, setPresets] = useState(loadResourcePresets)
	const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
	const [saveOpen, setSaveOpen] = useState(false)
	const [name, setName] = useState('')
	const [toDelete, setToDelete] = useState<ResourcePreset | null>(null)

	/** The saved preset with the typed name, which saving would replace. */
	const existing = presets.find((preset) => isSamePresetName(preset.name, name))
	/** The preset matching the current selection, if any: suggested as the name and marked in the menu. */
	const current = presets.find((preset) => matches(preset, excluded))

	const openSave = () => {
		setName(current?.name ?? '')
		setSaveOpen(true)
	}

	const save = (e: FormEvent) => {
		e.preventDefault()
		if (name.trim() === '') return
		setPresets(saveResourcePreset(name, excluded))
		setSaveOpen(false)
	}

	const restore = (preset: ResourcePreset) => {
		onExcludedChange(new Set(preset.excludedResources))
		setMenuAnchor(null)
	}

	const confirmDelete = () => {
		if (toDelete) setPresets(deleteResourcePreset(toDelete.name))
		setToDelete(null)
	}

	return (
		<>
			<Button onClick={openSave}>Save selection…</Button>
			<Button
				onClick={(e) => setMenuAnchor(e.currentTarget)}
				disabled={presets.length === 0}
				aria-haspopup="menu"
			>
				Saved selections ({presets.length})
			</Button>

			<Menu anchorEl={menuAnchor} open={menuAnchor != null} onClose={() => setMenuAnchor(null)}>
				{presets.map((preset) => {
					const off = preset.excludedResources.length
					return (
						<MenuItem
							key={preset.name}
							selected={preset === current}
							onClick={() => restore(preset)}
							title="Restore this selection"
						>
							<ListItemText
								primary={preset.name}
								secondary={off === 0 ? 'Every resource' : `${off} resource${off === 1 ? '' : 's'} off`}
							/>
							{/* Deleting doesn't restore the preset too, hence stopPropagation. */}
							<IconButton
								edge="end"
								size="small"
								sx={{ml: 2}}
								aria-label={`Delete ${preset.name}`}
								title="Delete this saved selection"
								onClick={(e) => {
									e.stopPropagation()
									setMenuAnchor(null)
									setToDelete(preset)
								}}
							>
								<SvgIcon fontSize="small">
									<path d={deletePath}/>
								</SvgIcon>
							</IconButton>
						</MenuItem>
					)
				})}
			</Menu>

			<Dialog open={saveOpen} onClose={() => setSaveOpen(false)} fullWidth maxWidth="xs">
				<form onSubmit={save}>
					<DialogTitle>Save resource selection</DialogTitle>
					<DialogContent>
						<TextField
							autoFocus
							fullWidth
							margin="dense"
							label="Name"
							value={name}
							onChange={(e) => setName(e.target.value)}
							helperText={existing ? `Replaces the saved selection "${existing.name}"` : ' '}
						/>
					</DialogContent>
					<DialogActions>
						<Button onClick={() => setSaveOpen(false)}>Cancel</Button>
						<Button type="submit" variant="contained" disabled={name.trim() === ''}>
							{existing ? 'Replace' : 'Save'}
						</Button>
					</DialogActions>
				</form>
			</Dialog>

			<Dialog open={toDelete != null} onClose={() => setToDelete(null)}>
				<DialogTitle>Delete saved selection?</DialogTitle>
				<DialogContent>
					<DialogContentText>
						"{toDelete?.name}" will be deleted. The resources that are ticked now stay as they are.
					</DialogContentText>
				</DialogContent>
				<DialogActions>
					<Button onClick={() => setToDelete(null)}>Cancel</Button>
					<Button color="error" onClick={confirmDelete}>Delete</Button>
				</DialogActions>
			</Dialog>
		</>
	)
}
