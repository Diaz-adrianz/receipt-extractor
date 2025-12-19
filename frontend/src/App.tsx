import axios from 'axios';
import { useFormik } from 'formik';
import { CameraIcon, MinusIcon, ReceiptIcon, Trash2Icon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import * as y from 'yup';
import { formatMoney, formatTime } from './utils';

const BACKEND_URL = 'http://localhost:5001';
// const BACKEND_URL = 'https://vehicle-beaver-wiley-wash.trycloudflare.com';

const ReceiptItem = y.object({
	name: y.string().required('Wajib diisi'),
	qty: y.number().optional(),
	price: y.number().optional(),
	subtotal: y.number().optional(),
});

type ReceiptItem = y.InferType<typeof ReceiptItem>;

const Receipt = y.object({
	total: y.number().optional(),
	items: y.array().of(ReceiptItem).optional(),
});

type Receipt = y.InferType<typeof Receipt> & {
	id: number;
	date: string;
};

function App() {
	const [receipts, setReceipts] = useState<Receipt[]>([]);
	const fileInputRef = useRef<HTMLInputElement>(null);

	const getReceipts = async () => {
		try {
			const data = await axios.get<Receipt[]>(BACKEND_URL + '/receipts');
			setReceipts(data.data);
		} catch {
			toast.error('Gagal mengambil data');
		}
	};

	const deleteReceipt = async (id: number) => {
		try {
			await axios.delete(BACKEND_URL + '/receipts/' + id);
			getReceipts();
			toast.success('Berhasil menghapus data');
		} catch {
			toast.error('Gagal menghapus data');
		}
	};

	useEffect(() => {
		getReceipts();
	}, []);

	const form = useFormik<Omit<Receipt, 'id' | 'date'>>({
		initialValues: {
			items: [],
			total: 0,
		},
		validationSchema: Receipt,
		onSubmit: async (data, { setSubmitting, resetForm }) => {
			setSubmitting(true);

			try {
				await axios.post(BACKEND_URL + '/receipts', data);
				getReceipts();
				resetForm();
				toast.success('Berhasil menyimpan data transaksi');
			} catch {
				toast.error('Gagal menyimpan data transaksi');
			} finally {
				setSubmitting(false);
				(document.getElementById('modal-form') as HTMLDialogElement | undefined)?.close();
			}
		},
	});

	const openCamera = () => {
		fileInputRef.current?.click();
	};

	const handleCapture = async (file?: File) => {
		if (!file) return;
		const id = toast.loading('Memproses gambar');

		const data = new FormData();
		data.append('file', file);

		try {
			const res = await axios.post<Receipt>(BACKEND_URL + '/process_receipt', data);
			form.setValues(res.data);
			(document.getElementById('modal-form') as HTMLDialogElement | undefined)?.showModal();
		} catch {
			toast.error('Gagal mengekstraksi data');
		} finally {
			toast.done(id);
		}
	};

	return (
		<>
			{/* data list  */}
			<div className="w-full max-w-7xl mx-auto p-4">
				<div className="flex gap-2 items-center border-b pb-4 mb-4">
					<ReceiptIcon className="text-primary" size={40} />
					<h1 className="text-3xl font-bold">MyTransaksi</h1>
				</div>

				<div className="flex flex-col gap-3">
					{receipts.map((receipt, i) => (
						<div key={i} className="collapse collapse-arrow bg-base-100 border border-base-300">
							<input type="radio" name="receipt" />
							<div className="collapse-title flex items-center justify-between">
								<div>
									<h4 className="text-xl font-bold">{formatMoney(receipt.total)}</h4>
									<span className="text-sm text-base-content/60">{formatTime(receipt.date, 'dddd, DD MMM YYYY')}</span>
								</div>
								<div className="badge badge-primary">{receipt.items?.length} item</div>
							</div>
							<div className="collapse-content ">
								<div className="flex flex-col gap-2">
									{receipt.items?.map((item, j) => (
										<div key={j} className="flex items-center justify-between border-b pb-2 border-base-content/40">
											<div>
												<h4>{item.name}</h4>
												<span className="text-sm text-base-content/60">
													{item.qty}x {formatMoney(item.price)}
												</span>
											</div>
											<h4>{formatMoney(item.subtotal)}</h4>
										</div>
									))}

									<div>
										<button onClick={() => deleteReceipt(receipt.id)} className="btn btn-sm btn-error btn-soft">
											<Trash2Icon size={14} /> Hapus
										</button>
									</div>
								</div>
							</div>
						</div>
					))}
				</div>
			</div>

			{/* camera action  */}
			<button
				onClick={openCamera}
				className="btn btn-primary fixed z-10 bottom-4 right-4 btn-circle btn-xl tooltip"
				data-tip="Tambah"
			>
				<CameraIcon />
			</button>

			<input
				type="file"
				ref={fileInputRef}
				accept="image/*"
				capture="environment"
				style={{ display: 'none' }}
				onChange={(e) => handleCapture(e.target.files?.[0])}
			/>

			{/* form  */}
			<dialog id="modal-form" className="modal">
				<div className="modal-box w-11/12 max-w-3xl">
					<h3 className="font-bold text-xl">Tambah Data</h3>

					<form onSubmit={form.handleSubmit} className="flex flex-col gap-2">
						<fieldset className="fieldset">
							<legend className="fieldset-legend">Total</legend>
							<input
								type="number"
								className="input"
								name="total"
								value={form.values.total}
								onChange={form.handleChange}
							/>
							<p className="label text-error">{form.errors.total}</p>
						</fieldset>

						<div className="flex flex-col overflow-x-auto">
							{form.values.items?.map((item, i) => (
								<div key={i} className="flex gap-2 items-center">
									<button
										className="btn btn-sm btn-error btn-square"
										type="button"
										onClick={() => form.setFieldValue('items', [...(form.values.items ?? []).filter((_, j) => j != i)])}
									>
										<MinusIcon />
									</button>

									<fieldset className="fieldset min-w-60">
										<legend className="fieldset-legend">Nama</legend>
										<input
											type="text"
											className="input"
											name={`items[${i}].name`}
											value={item.name}
											onChange={form.handleChange}
										/>
										<p className="label text-error">{(form.errors.items?.[i] as any)?.name}</p>
									</fieldset>

									<fieldset className="fieldset">
										<legend className="fieldset-legend">Qty</legend>
										<input
											type="number"
											className="input"
											name={`items[${i}].qty`}
											value={item.qty}
											onChange={form.handleChange}
										/>
										<p className="label text-error">{(form.errors.items?.[i] as any)?.qty}</p>
									</fieldset>

									<fieldset className="fieldset min-w-32">
										<legend className="fieldset-legend">Harga</legend>
										<input
											type="number"
											className="input"
											name={`items[${i}].price`}
											value={item.price}
											onChange={form.handleChange}
										/>
										<p className="label text-error">{(form.errors.items?.[i] as any)?.price}</p>
									</fieldset>

									<fieldset className="fieldset min-w-32">
										<legend className="fieldset-legend">Subtotal</legend>
										<input
											type="number"
											className="input"
											name={`items[${i}].subtotal`}
											value={item.subtotal}
											onChange={form.handleChange}
										/>
										<p className="label text-error">{(form.errors.items?.[i] as any)?.subtotal}</p>
									</fieldset>
								</div>
							))}
						</div>

						<div>
							<button
								type="button"
								className="btn btn-sm"
								onClick={() => form.setFieldValue('items', [...(form.values.items ?? []), {}])}
							>
								Tambah
							</button>
						</div>

						<button type="submit" className="btn btn-primary w-full" disabled={form.isSubmitting}>
							{form.isSubmitting ? 'Menyimpan...' : 'Simpan'}
						</button>
					</form>
				</div>
			</dialog>
		</>
	);
}

export default App;

