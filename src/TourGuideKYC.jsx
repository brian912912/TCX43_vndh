import { useState } from 'react';
import { 
  Upload, 
  X, 
  CheckCircle2, 
  Lock, 
  Camera,
  MapPin,
  Phone,
  Mail,
  AlertCircle
} from 'lucide-react';
import { DatePicker, Select, Input, Button } from 'antd';

const { TextArea } = Input;
const { Option } = Select;

export default function TourGuideKYC({ onClose }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState({
    // Step 1
    fullName: '',
    dateOfBirth: null,
    gender: '',
    phoneNumber: '',
    email: '',
    phoneVerified: false,
    emailVerified: false,
    address: '',
    tourLocation: '',
    emergencyContact: '',
    emergencyPhone: '',
    
    // Step 2
    idType: '',
    idNumber: '',
    idFront: null,
    idBack: null,
    licenseId: '',
    licenseType: '',
    licenseFile: null,
    additionalCerts: [],
    
    // Step 3
    bankName: '',
    accountNumber: '',
    accountHolderName: '',
    
    // Step 4
    profilePhoto: null,
    specialties: [],
    bio: ''
  });

  const steps = [
    { id: 1, title: 'Personal Info' },
    { id: 2, title: 'Verification & License' },
    { id: 3, title: 'Payout Details' },
    { id: 4, title: 'Profile Setup' }
  ];

  const specialtyOptions = ['Foodie', 'Photography', 'History', 'LocalCulture', 'HiddenGems', 'Adventure', 'Family', 'Nightlife', 'Art', 'Nature'];

  const handleNext = () => {
    if (currentStep < 4) setCurrentStep(currentStep + 1);
  };

  const handlePrevious = () => {
    if (currentStep > 1) setCurrentStep(currentStep - 1);
  };

  const handleSpecialtyToggle = (specialty) => {
    setFormData(prev => ({
      ...prev,
      specialties: prev.specialties.includes(specialty)
        ? prev.specialties.filter(s => s !== specialty)
        : [...prev.specialties, specialty]
    }));
  };

  const UploadZone = ({ label, file, onFileChange, onRemove, accept = 'image/*' }) => (
    <div className="border-2 border-dashed border-slate-300 rounded-2xl p-6 text-center hover:border-slate-400 transition-colors">
      {file ? (
        <div className="relative">
          <img src={file.preview} alt={label} className="w-full h-40 object-cover rounded-xl" />
          <button
            onClick={onRemove}
            className="absolute top-2 right-2 p-1.5 bg-white rounded-full shadow-lg hover:bg-slate-100"
          >
            <X size={16} />
          </button>
        </div>
      ) : (
        <div>
          <Upload size={32} className="mx-auto mb-3 text-slate-400" />
          <p className="text-sm font-medium text-slate-600 mb-1">{label}</p>
          <p className="text-xs text-slate-400">Drag & drop or click to upload</p>
          <input
            type="file"
            accept={accept}
            onChange={onFileChange}
            className="hidden"
            id={`upload-${label}`}
          />
          <label
            htmlFor={`upload-${label}`}
            className="inline-block mt-3 px-4 py-2 text-sm font-semibold rounded-xl border border-slate-300 hover:bg-slate-50 cursor-pointer"
          >
            Choose File
          </label>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Progress Stepper Header */}
      <div className="bg-white border-b border-slate-200 px-6 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-2xl font-black text-slate-900">Tour Guide Verification</h1>
            <button
              onClick={onClose}
              className="p-2 rounded-xl hover:bg-slate-100 transition-colors"
            >
              <X size={24} className="text-slate-600" />
            </button>
          </div>
          <div className="flex items-center justify-between">
            {steps.map((step, idx) => (
              <div key={step.id} className="flex items-center flex-1">
                <div className="flex flex-col items-center">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm transition-all ${
                      currentStep >= step.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {currentStep > step.id ? <CheckCircle2 size={18} /> : step.id}
                  </div>
                  <span
                    className={`text-xs font-semibold mt-2 ${
                      currentStep >= step.id ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    {step.title}
                  </span>
                </div>
                {idx < steps.length - 1 && (
                  <div
                    className={`flex-1 h-0.5 mx-4 ${
                      currentStep > step.id ? 'bg-slate-900' : 'bg-slate-200'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Main Form Content */}
      <div className="flex-1 px-6 py-8">
        <div className="max-w-4xl mx-auto">
          
          {/* STEP 1: Personal & Contact Information */}
          {currentStep === 1 && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <h2 className="text-lg font-bold text-slate-900 mb-6">Personal Information</h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="md:col-span-2">
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Legal Full Name</label>
                    <Input
                      size="large"
                      placeholder="Enter your full legal name"
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Date of Birth</label>
                    <DatePicker
                      size="large"
                      className="w-full"
                      placeholder="Select date"
                      value={formData.dateOfBirth}
                      onChange={(date) => setFormData({ ...formData, dateOfBirth: date })}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Gender</label>
                    <Select
                      size="large"
                      className="w-full"
                      placeholder="Select gender"
                      value={formData.gender}
                      onChange={(value) => setFormData({ ...formData, gender: value })}
                    >
                      <Option value="male">Male</Option>
                      <Option value="female">Female</Option>
                      <Option value="other">Other</Option>
                      <Option value="prefer-not">Prefer not to say</Option>
                    </Select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Phone Number</label>
                    <div className="relative">
                      <Input
                        size="large"
                        placeholder="+84 XXX XXX XXXX"
                        prefix={<Phone size={18} className="text-slate-400" />}
                        value={formData.phoneNumber}
                        onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                      />
                      {formData.phoneVerified && (
                        <CheckCircle2 size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-green-500" />
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Email Address</label>
                    <div className="relative">
                      <Input
                        size="large"
                        placeholder="your@email.com"
                        prefix={<Mail size={18} className="text-slate-400" />}
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      />
                      {formData.emailVerified && (
                        <CheckCircle2 size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-green-500" />
                      )}
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Residential Address</label>
                    <Input
                      size="large"
                      placeholder="Enter your full address"
                      prefix={<MapPin size={18} className="text-slate-400" />}
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Primary Tour Location</label>
                    <Select
                      size="large"
                      className="w-full"
                      placeholder="Select city"
                      value={formData.tourLocation}
                      onChange={(value) => setFormData({ ...formData, tourLocation: value })}
                    >
                      <Option value="hanoi">Hà Nội</Option>
                      <Option value="hcmc">Hồ Chí Minh</Option>
                      <Option value="danang">Đà Nẵng</Option>
                      <Option value="hoian">Hội An</Option>
                      <Option value="sapa">Sapa</Option>
                    </Select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Emergency Contact Name</label>
                    <Input
                      size="large"
                      placeholder="Contact person name"
                      value={formData.emergencyContact}
                      onChange={(e) => setFormData({ ...formData, emergencyContact: e.target.value })}
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Emergency Contact Phone</label>
                    <Input
                      size="large"
                      placeholder="Emergency contact phone number"
                      value={formData.emergencyPhone}
                      onChange={(e) => setFormData({ ...formData, emergencyPhone: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Identity & Professional Certification Verification */}
          {currentStep === 2 && (
            <div className="space-y-6">
              {/* Government ID Section */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <h2 className="text-lg font-bold text-slate-900 mb-6">Government ID / Passport</h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">ID Type</label>
                    <Select
                      size="large"
                      className="w-full"
                      placeholder="Select ID type"
                      value={formData.idType}
                      onChange={(value) => setFormData({ ...formData, idType: value })}
                    >
                      <Option value="idcard">National ID Card</Option>
                      <Option value="passport">Passport</Option>
                    </Select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">ID Number</label>
                    <Input
                      size="large"
                      placeholder="Enter ID number"
                      value={formData.idNumber}
                      onChange={(e) => setFormData({ ...formData, idNumber: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <UploadZone
                    label="Front Side"
                    file={formData.idFront}
                    onFileChange={(e) => setFormData({ 
                      ...formData, 
                      idFront: { 
                        file: e.target.files[0], 
                        preview: URL.createObjectURL(e.target.files[0]) 
                      } 
                    })}
                    onRemove={() => setFormData({ ...formData, idFront: null })}
                  />
                  <UploadZone
                    label="Back Side"
                    file={formData.idBack}
                    onFileChange={(e) => setFormData({ 
                      ...formData, 
                      idBack: { 
                        file: e.target.files[0], 
                        preview: URL.createObjectURL(e.target.files[0]) 
                      } 
                    })}
                    onRemove={() => setFormData({ ...formData, idBack: null })}
                  />
                </div>
              </div>

              {/* Tour Guide License Section */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <h2 className="text-lg font-bold text-slate-900 mb-6">Official Tour Guide License</h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">License ID</label>
                    <Input
                      size="large"
                      placeholder="Enter license ID"
                      value={formData.licenseId}
                      onChange={(e) => setFormData({ ...formData, licenseId: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">License Type</label>
                    <Select
                      size="large"
                      className="w-full"
                      placeholder="Select license type"
                      value={formData.licenseType}
                      onChange={(value) => setFormData({ ...formData, licenseType: value })}
                    >
                      <Option value="domestic">Domestic Tour Guide</Option>
                      <Option value="international">International Tour Guide</Option>
                      <Option value="local">Local Companion</Option>
                    </Select>
                  </div>
                </div>

                <UploadZone
                  label="License Card"
                  file={formData.licenseFile}
                  onFileChange={(e) => setFormData({ 
                    ...formData, 
                    licenseFile: { 
                      file: e.target.files[0], 
                      preview: URL.createObjectURL(e.target.files[0]) 
                    } 
                  })}
                  onRemove={() => setFormData({ ...formData, licenseFile: null })}
                />
              </div>

              {/* Optional Credentials Section */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <h2 className="text-lg font-bold text-slate-900 mb-6">Optional Credentials</h2>
                <p className="text-sm text-slate-500 mb-4">
                  Upload supporting certificates (Language proficiency, First Aid, Tourism degrees, etc.)
                </p>
                <UploadZone
                  label="Additional Certificates"
                  file={formData.additionalCerts[0]}
                  onFileChange={(e) => setFormData({ 
                    ...formData, 
                    additionalCerts: [{ 
                      file: e.target.files[0], 
                      preview: URL.createObjectURL(e.target.files[0]) 
                    }, ...formData.additionalCerts.slice(1)]
                  })}
                  onRemove={() => setFormData({ ...formData, additionalCerts: [] })}
                  accept="image/*,.pdf"
                />
              </div>
            </div>
          )}

          {/* STEP 3: Payout & Bank Account Details */}
          {currentStep === 3 && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <h2 className="text-lg font-bold text-slate-900 mb-6">Bank Account Details</h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Bank Name</label>
                    <Select
                      size="large"
                      className="w-full"
                      placeholder="Select your bank"
                      value={formData.bankName}
                      onChange={(value) => setFormData({ ...formData, bankName: value })}
                    >
                      <Option value="vietcombank">Vietcombank</Option>
                      <Option value="techcombank">Techcombank</Option>
                      <Option value="mbbank">MB Bank</Option>
                      <Option value="bidv">BIDV</Option>
                      <Option value="acb">ACB</Option>
                      <Option value="other">Other</Option>
                    </Select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Account Number</label>
                    <Input
                      size="large"
                      placeholder="Enter account number"
                      value={formData.accountNumber}
                      onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Account Holder Name</label>
                    <Input
                      size="large"
                      placeholder="Account holder name (AUTO UPPERCASE)"
                      value={formData.accountHolderName}
                      onChange={(e) => setFormData({ 
                        ...formData, 
                        accountHolderName: e.target.value.toUpperCase() 
                      })}
                    />
                    <div className="flex items-start gap-2 mt-2">
                      <AlertCircle size={16} className="text-slate-400 mt-0.5 flex-shrink-0" />
                      <p className="text-xs text-slate-500">
                        Account holder name must match official identity documents.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: Initial Public Profile Setup */}
          {currentStep === 4 && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <h2 className="text-lg font-bold text-slate-900 mb-6">Profile Photo</h2>
                
                <div className="flex justify-center mb-6">
                  <div className="relative">
                    {formData.profilePhoto ? (
                      <img
                        src={formData.profilePhoto.preview}
                        alt="Profile"
                        className="w-40 h-40 rounded-full object-cover border-4 border-white shadow-lg"
                      />
                    ) : (
                      <div className="w-40 h-40 rounded-full border-4 border-dashed border-slate-300 flex items-center justify-center bg-slate-50">
                        <Camera size={32} className="text-slate-400" />
                      </div>
                    )}
                    <button
                      onClick={() => setFormData({ ...formData, profilePhoto: null })}
                      className="absolute bottom-0 right-0 p-2 bg-white rounded-full shadow-lg hover:bg-slate-100"
                    >
                      {formData.profilePhoto ? <X size={16} /> : <Camera size={16} />}
                    </button>
                  </div>
                </div>

                <div className="text-center">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setFormData({ 
                      ...formData, 
                      profilePhoto: { 
                        file: e.target.files[0], 
                        preview: URL.createObjectURL(e.target.files[0]) 
                      } 
                    })}
                    className="hidden"
                    id="profile-upload"
                  />
                  <label
                    htmlFor="profile-upload"
                    className="inline-block px-6 py-2.5 text-sm font-semibold rounded-xl border border-slate-300 hover:bg-slate-50 cursor-pointer"
                  >
                    {formData.profilePhoto ? 'Change Photo' : 'Upload Photo'}
                  </label>
                  <p className="text-xs text-slate-400 mt-2">Recommended: Square format, high resolution</p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <h2 className="text-lg font-bold text-slate-900 mb-6">Specialties</h2>
                <div className="flex flex-wrap gap-2">
                  {specialtyOptions.map((specialty) => (
                    <button
                      key={specialty}
                      onClick={() => handleSpecialtyToggle(specialty)}
                      className={`px-4 py-2 rounded-full text-sm font-semibold transition-all ${
                        formData.specialties.includes(specialty)
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      #{specialty}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <h2 className="text-lg font-bold text-slate-900 mb-6">About Me</h2>
                <TextArea
                  rows={6}
                  placeholder="Tell travelers about yourself, your experience, and what makes your tours special..."
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  maxLength={500}
                  showCount
                  className="text-base"
                />
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Sticky Bottom Action Bar */}
      <div className="sticky bottom-0 bg-white border-t border-slate-200 px-6 py-4 shadow-lg">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock size={16} className="text-slate-500" />
            <p className="text-xs text-slate-500">
              Your data is encrypted and secure under ISO/IEC 27001 standards.
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <Button
              size="large"
              className="px-8"
              onClick={() => {/* Save draft logic */}}
            >
              Save Draft
            </Button>
            {currentStep > 1 && (
              <Button
                size="large"
                className="px-8"
                onClick={handlePrevious}
              >
                Previous
              </Button>
            )}
            {currentStep < 4 ? (
              <Button
                type="primary"
                size="large"
                className="px-8"
                onClick={handleNext}
              >
                Next
              </Button>
            ) : (
              <Button
                type="primary"
                size="large"
                className="px-8"
                onClick={() => {/* Submit logic */}}
              >
                Submit for Verification
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
